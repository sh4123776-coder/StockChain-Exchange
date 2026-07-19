package com.stockchain.exchange.funding;

import com.stockchain.exchange.audit.AuditEvent;
import com.stockchain.exchange.audit.AuditEventRepository;
import com.stockchain.exchange.common.ApiException;
import com.stockchain.exchange.common.DomainTypes.BankChangeStatus;
import com.stockchain.exchange.common.DomainTypes.ClientRelationshipStatus;
import com.stockchain.exchange.common.DomainTypes.EntryDirection;
import com.stockchain.exchange.common.DomainTypes.FundingAccountType;
import com.stockchain.exchange.common.DomainTypes.FundingRequestStatus;
import com.stockchain.exchange.common.DomainTypes.FundingRequestType;
import com.stockchain.exchange.common.DomainTypes.ParticipantStatus;
import com.stockchain.exchange.common.DomainTypes.ParticipantType;
import com.stockchain.exchange.identity.Participant;
import com.stockchain.exchange.identity.ParticipantRepository;
import com.stockchain.exchange.trading.CashAccount;
import com.stockchain.exchange.trading.CashAccountRepository;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class FundingService {
    private final ParticipantRepository participants;
    private final ClientProfileRepository profiles;
    private final ClientCashAccountRepository clientAccounts;
    private final BankClientMoneyAccountRepository clientMoneyAccounts;
    private final SettlementAccountRepository settlementAccounts;
    private final FundingRequestRepository requests;
    private final BankChangeRequestRepository bankChanges;
    private final FundingEntryRepository entries;
    private final CashAccountRepository proprietaryAccounts;
    private final AuditEventRepository audit;

    public FundingService(ParticipantRepository participants, ClientProfileRepository profiles,
                          ClientCashAccountRepository clientAccounts,
                          BankClientMoneyAccountRepository clientMoneyAccounts,
                          SettlementAccountRepository settlementAccounts, FundingRequestRepository requests,
                          BankChangeRequestRepository bankChanges, FundingEntryRepository entries,
                          CashAccountRepository proprietaryAccounts, AuditEventRepository audit) {
        this.participants = participants;
        this.profiles = profiles;
        this.clientAccounts = clientAccounts;
        this.clientMoneyAccounts = clientMoneyAccounts;
        this.settlementAccounts = settlementAccounts;
        this.requests = requests;
        this.bankChanges = bankChanges;
        this.entries = entries;
        this.proprietaryAccounts = proprietaryAccounts;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public ClientFundingView overview(String clientId) {
        ClientProfile profile = profile(clientId);
        ClientCashAccount account = clientAccounts.findByClientId(clientId)
            .orElseThrow(() -> ApiException.notFound("CLIENT_CASH_ACCOUNT_NOT_FOUND", "Compte espèces client introuvable."));
        BankClientMoneyAccount pool = clientMoneyAccounts.findByBankId(profile.getBank().getId())
            .orElseThrow(() -> ApiException.notFound("CLIENT_MONEY_ACCOUNT_NOT_FOUND", "Compte de cantonnement introuvable."));
        return new ClientFundingView(profile.getBank().getId(), profile.getBank().getDisplayName(),
            profile.getRelationshipStatus().name(), account.getBalance(), pool.getBalance(), account.getCurrency(),
            requests.findAllByClientIdOrderByCreatedAtDesc(clientId).stream().map(this::view).toList());
    }

    @Transactional(readOnly = true)
    public BankFundingView bankOverview(String bankId) {
        Participant bank = activeBank(bankId);
        CashAccount proprietary = proprietaryAccounts.findByOwnerId(bankId)
            .orElseThrow(() -> ApiException.notFound("CASH_ACCOUNT_NOT_FOUND", "Compte propriétaire introuvable."));
        BankClientMoneyAccount pool = clientMoneyAccounts.findByBankId(bankId)
            .orElseThrow(() -> ApiException.notFound("CLIENT_MONEY_ACCOUNT_NOT_FOUND", "Compte de cantonnement introuvable."));
        SettlementAccount settlement = settlementAccounts.findByBankId(bankId)
            .orElseThrow(() -> ApiException.notFound("SETTLEMENT_ACCOUNT_NOT_FOUND", "Compte de règlement introuvable."));
        long pending = requests.findAllByBankIdOrderByCreatedAtDesc(bankId).stream()
            .filter(r -> r.getStatus() == FundingRequestStatus.PENDING).count();
        return new BankFundingView(bank.getId(), bank.getDisplayName(), proprietary.getBalance(), pool.getBalance(),
            settlement.getBalance(), proprietary.getCurrency(), pending);
    }

    @Transactional
    public FundingRequestView createRequest(String clientId, FundingRequestType type, BigDecimal amount) {
        validateAmount(amount);
        Participant client = activeClient(clientId);
        ClientProfile profile = profile(clientId);
        if (profile.getRelationshipStatus() != ClientRelationshipStatus.ACTIVE) {
            throw ApiException.conflict("BANK_CHANGE_PENDING", "Aucune nouvelle demande de financement n'est possible pendant un changement de banque.");
        }
        activeBank(profile.getBank().getId());
        ClientCashAccount account = clientAccounts.findByClientId(clientId)
            .orElseThrow(() -> ApiException.notFound("CLIENT_CASH_ACCOUNT_NOT_FOUND", "Compte espèces client introuvable."));
        if (type == FundingRequestType.WITHDRAWAL && account.getBalance().compareTo(amount) < 0) {
            throw ApiException.conflict("INSUFFICIENT_CLIENT_FUNDS", "Le montant demandé dépasse le solde disponible.");
        }
        FundingRequest request = requests.save(new FundingRequest(client, profile.getBank(), type, amount));
        audit.save(new AuditEvent(clientId, "FUNDING_REQUEST_CREATED", "FUNDING_REQUEST", request.getId(), type.name() + ":" + amount));
        return view(request);
    }

    @Transactional
    public FundingRequestView cancelRequest(String clientId, String requestId) {
        FundingRequest request = lockedRequest(requestId);
        if (!request.getClient().getId().equals(clientId)) throw ApiException.forbidden("FUNDING_REQUEST_FORBIDDEN", "Cette demande ne vous appartient pas.");
        ensurePending(request.getStatus());
        request.cancel(clientId);
        audit.save(new AuditEvent(clientId, "FUNDING_REQUEST_CANCELLED", "FUNDING_REQUEST", requestId, request.getRequestType().name()));
        return view(request);
    }

    @Transactional(readOnly = true)
    public List<FundingRequestView> bankRequests(String bankId) {
        activeBank(bankId);
        return requests.findAllByBankIdOrderByCreatedAtDesc(bankId).stream().map(this::view).toList();
    }

    @Transactional
    public FundingRequestView approveRequest(String bankId, String requestId) {
        activeBank(bankId);
        FundingRequest request = lockedRequest(requestId);
        requireBank(request.getBank(), bankId);
        ensurePending(request.getStatus());
        ClientCashAccount clientAccount = clientAccounts.findLockedByClientId(request.getClient().getId())
            .orElseThrow(() -> ApiException.notFound("CLIENT_CASH_ACCOUNT_NOT_FOUND", "Compte espèces client introuvable."));
        BankClientMoneyAccount pool = clientMoneyAccounts.findLockedByBankId(bankId)
            .orElseThrow(() -> ApiException.notFound("CLIENT_MONEY_ACCOUNT_NOT_FOUND", "Compte de cantonnement introuvable."));
        SettlementAccount settlement = settlementAccounts.findLockedByBankId(bankId)
            .orElseThrow(() -> ApiException.notFound("SETTLEMENT_ACCOUNT_NOT_FOUND", "Compte de règlement introuvable."));

        BigDecimal amount = request.getAmount();
        if (request.getRequestType() == FundingRequestType.DEPOSIT) {
            settlement.debit(amount);
            clientAccount.credit(amount);
            pool.credit(amount);
            entry(FundingAccountType.SETTLEMENT, settlement.getId(), EntryDirection.DEBIT, amount, "EXTERNAL_DEPOSIT", requestId);
            entry(FundingAccountType.CLIENT_CASH, clientAccount.getId(), EntryDirection.CREDIT, amount, "EXTERNAL_DEPOSIT", requestId);
            entry(FundingAccountType.CLIENT_MONEY_POOL, pool.getId(), EntryDirection.CREDIT, amount, "EXTERNAL_DEPOSIT", requestId);
        } else {
            if (clientAccount.getBalance().compareTo(amount) < 0) {
                request.reject(bankId, "Solde disponible insuffisant au moment du traitement.");
                audit.save(new AuditEvent(bankId, "FUNDING_REQUEST_REJECTED", "FUNDING_REQUEST", requestId, "INSUFFICIENT_CLIENT_FUNDS"));
                return view(request);
            }
            clientAccount.debit(amount);
            pool.debit(amount);
            settlement.credit(amount);
            entry(FundingAccountType.CLIENT_CASH, clientAccount.getId(), EntryDirection.DEBIT, amount, "EXTERNAL_WITHDRAWAL", requestId);
            entry(FundingAccountType.CLIENT_MONEY_POOL, pool.getId(), EntryDirection.DEBIT, amount, "EXTERNAL_WITHDRAWAL", requestId);
            entry(FundingAccountType.SETTLEMENT, settlement.getId(), EntryDirection.CREDIT, amount, "EXTERNAL_WITHDRAWAL", requestId);
        }
        request.approve(bankId);
        audit.save(new AuditEvent(bankId, "FUNDING_REQUEST_APPROVED", "FUNDING_REQUEST", requestId, request.getRequestType().name() + ":" + amount));
        return view(request);
    }

    @Transactional
    public FundingRequestView rejectRequest(String bankId, String requestId, String reason) {
        activeBank(bankId);
        FundingRequest request = lockedRequest(requestId);
        requireBank(request.getBank(), bankId);
        ensurePending(request.getStatus());
        if (reason == null || reason.isBlank()) throw ApiException.badRequest("REJECTION_REASON_REQUIRED", "Le motif de rejet est obligatoire.");
        request.reject(bankId, reason.trim());
        audit.save(new AuditEvent(bankId, "FUNDING_REQUEST_REJECTED", "FUNDING_REQUEST", requestId, reason.trim()));
        return view(request);
    }

    @Transactional
    public BankChangeView createBankChange(String clientId, String targetBankId) {
        Participant client = activeClient(clientId);
        Participant targetBank = activeBank(targetBankId);
        ClientProfile profile = profiles.findLockedByClientId(clientId)
            .orElseThrow(() -> ApiException.notFound("CLIENT_PROFILE_NOT_FOUND", "Profil bancaire du client introuvable."));
        if (profile.getBank().getId().equals(targetBankId)) throw ApiException.conflict("BANK_ALREADY_SELECTED", "Cette banque conserve déjà votre compte.");
        if (bankChanges.existsByClientIdAndStatus(clientId, BankChangeStatus.PENDING)) throw ApiException.conflict("BANK_CHANGE_ALREADY_PENDING", "Une demande de changement est déjà en attente.");
        if (requests.existsByClientIdAndStatus(clientId, FundingRequestStatus.PENDING)) throw ApiException.conflict("FUNDING_REQUEST_PENDING", "Traitez ou annulez les demandes de financement en attente avant de changer de banque.");
        BankChangeRequest request = bankChanges.save(new BankChangeRequest(client, profile.getBank(), targetBank));
        profile.beginTransfer();
        audit.save(new AuditEvent(clientId, "BANK_CHANGE_REQUESTED", "BANK_CHANGE_REQUEST", request.getId(), targetBankId));
        return view(request);
    }

    @Transactional(readOnly = true)
    public List<BankChangeView> bankChanges(String participantId, ParticipantType role) {
        if (role == ParticipantType.CLIENT) return bankChanges.findAllByClientIdOrderByCreatedAtDesc(participantId).stream().map(this::view).toList();
        if (role == ParticipantType.BANK) return bankChanges.findAllByTargetBankIdOrderByCreatedAtDesc(participantId).stream().map(this::view).toList();
        throw ApiException.forbidden("ROLE_FORBIDDEN", "Votre rôle ne permet pas de consulter ces demandes.");
    }

    @Transactional
    public BankChangeView approveBankChange(String bankId, String requestId) {
        activeBank(bankId);
        BankChangeRequest request = lockedBankChange(requestId);
        requireBank(request.getTargetBank(), bankId);
        ensurePending(request.getStatus());
        String clientId = request.getClient().getId();
        if (requests.existsByClientIdAndStatus(clientId, FundingRequestStatus.PENDING)) throw ApiException.conflict("FUNDING_REQUEST_PENDING", "Une demande de financement est encore en attente.");
        ClientProfile profile = profiles.findLockedByClientId(clientId).orElseThrow();
        ClientCashAccount account = clientAccounts.findLockedByClientId(clientId).orElseThrow();
        String currentBankId = request.getCurrentBank().getId();
        String firstBankId = currentBankId.compareTo(bankId) < 0 ? currentBankId : bankId;
        String secondBankId = firstBankId.equals(currentBankId) ? bankId : currentBankId;
        BankClientMoneyAccount firstPool = clientMoneyAccounts.findLockedByBankId(firstBankId).orElseThrow();
        BankClientMoneyAccount secondPool = clientMoneyAccounts.findLockedByBankId(secondBankId).orElseThrow();
        BankClientMoneyAccount currentPool = firstBankId.equals(currentBankId) ? firstPool : secondPool;
        BankClientMoneyAccount targetPool = firstBankId.equals(bankId) ? firstPool : secondPool;
        BigDecimal amount = account.getBalance();
        if (amount.signum() > 0) {
            currentPool.debit(amount);
            targetPool.credit(amount);
            entry(FundingAccountType.CLIENT_MONEY_POOL, currentPool.getId(), EntryDirection.DEBIT, amount, "BROKER_TRANSFER", requestId);
            entry(FundingAccountType.CLIENT_MONEY_POOL, targetPool.getId(), EntryDirection.CREDIT, amount, "BROKER_TRANSFER", requestId);
        }
        account.changeBank(request.getTargetBank());
        profile.changeBank(request.getTargetBank());
        request.approve(bankId);
        audit.save(new AuditEvent(bankId, "BANK_CHANGE_APPROVED", "BANK_CHANGE_REQUEST", requestId, request.getCurrentBank().getId() + "->" + bankId));
        return view(request);
    }

    @Transactional
    public BankChangeView rejectBankChange(String bankId, String requestId, String reason) {
        activeBank(bankId);
        BankChangeRequest request = lockedBankChange(requestId);
        requireBank(request.getTargetBank(), bankId);
        ensurePending(request.getStatus());
        if (reason == null || reason.isBlank()) throw ApiException.badRequest("REJECTION_REASON_REQUIRED", "Le motif de rejet est obligatoire.");
        request.reject(bankId, reason.trim());
        profiles.findLockedByClientId(request.getClient().getId()).orElseThrow().cancelTransfer();
        audit.save(new AuditEvent(bankId, "BANK_CHANGE_REJECTED", "BANK_CHANGE_REQUEST", requestId, reason.trim()));
        return view(request);
    }

    @Transactional
    public BankChangeView cancelBankChange(String clientId, String requestId) {
        BankChangeRequest request = lockedBankChange(requestId);
        if (!request.getClient().getId().equals(clientId)) throw ApiException.forbidden("BANK_CHANGE_FORBIDDEN", "Cette demande ne vous appartient pas.");
        ensurePending(request.getStatus());
        request.cancel(clientId);
        profiles.findLockedByClientId(clientId).orElseThrow().cancelTransfer();
        audit.save(new AuditEvent(clientId, "BANK_CHANGE_CANCELLED", "BANK_CHANGE_REQUEST", requestId, request.getTargetBank().getId()));
        return view(request);
    }

    private ClientProfile profile(String clientId) {
        return profiles.findByClientId(clientId).orElseThrow(() -> ApiException.notFound("CLIENT_PROFILE_NOT_FOUND", "Profil bancaire du client introuvable."));
    }
    private Participant activeClient(String id) {
        Participant participant = participants.findById(id).orElseThrow(() -> ApiException.notFound("CLIENT_NOT_FOUND", "Client introuvable."));
        if (participant.getType() != ParticipantType.CLIENT || participant.getStatus() != ParticipantStatus.ACTIVE) throw ApiException.forbidden("CLIENT_INACTIVE", "Le client n'est pas actif.");
        return participant;
    }
    private Participant activeBank(String id) {
        Participant participant = participants.findById(id).orElseThrow(() -> ApiException.notFound("BANK_NOT_FOUND", "Banque introuvable."));
        if (participant.getType() != ParticipantType.BANK || participant.getStatus() != ParticipantStatus.ACTIVE) throw ApiException.forbidden("BANK_INACTIVE", "La banque n'est pas active.");
        return participant;
    }
    private FundingRequest lockedRequest(String id) { return requests.findLockedById(id).orElseThrow(() -> ApiException.notFound("FUNDING_REQUEST_NOT_FOUND", "Demande de financement introuvable.")); }
    private BankChangeRequest lockedBankChange(String id) { return bankChanges.findLockedById(id).orElseThrow(() -> ApiException.notFound("BANK_CHANGE_NOT_FOUND", "Demande de changement de banque introuvable.")); }
    private void ensurePending(Object status) { if (!"PENDING".equals(status.toString())) throw ApiException.conflict("REQUEST_NOT_PENDING", "Cette demande a déjà été traitée."); }
    private void requireBank(Participant bank, String bankId) { if (!bank.getId().equals(bankId)) throw ApiException.forbidden("BANK_REQUEST_FORBIDDEN", "Cette demande appartient à une autre banque."); }
    private void validateAmount(BigDecimal amount) { if (amount == null || amount.signum() <= 0) throw ApiException.badRequest("AMOUNT_INVALID", "Le montant doit être strictement positif."); }
    private void entry(FundingAccountType type, String accountId, EntryDirection direction, BigDecimal amount, String referenceType, String referenceId) {
        entries.save(new FundingEntry(type, accountId, direction, amount, referenceType, referenceId));
    }
    private FundingRequestView view(FundingRequest request) {
        return new FundingRequestView(request.getId(), request.getClient().getId(), request.getClient().getDisplayName(),
            request.getBank().getId(), request.getBank().getDisplayName(), request.getRequestType(), request.getStatus(),
            request.getAmount(), request.getRejectionReason(), request.getCreatedAt(), request.getProcessedAt());
    }
    private BankChangeView view(BankChangeRequest request) {
        return new BankChangeView(request.getId(), request.getClient().getId(), request.getClient().getDisplayName(),
            request.getCurrentBank().getId(), request.getCurrentBank().getDisplayName(), request.getTargetBank().getId(),
            request.getTargetBank().getDisplayName(), request.getStatus(), request.getRejectionReason(), request.getCreatedAt(), request.getProcessedAt());
    }

    public record ClientFundingView(String bankId, String bankName, String relationshipStatus, BigDecimal availableBalance,
                                    BigDecimal segregatedBankBalance, String currency, List<FundingRequestView> requests) {}
    public record BankFundingView(String bankId, String bankName, BigDecimal proprietaryBalance, BigDecimal clientMoneyBalance,
                                  BigDecimal settlementBalance, String currency, long pendingRequests) {}
    public record FundingRequestView(String id, String clientId, String clientName, String bankId, String bankName,
                                     FundingRequestType type, FundingRequestStatus status, BigDecimal amount,
                                     String rejectionReason, java.time.Instant createdAt, java.time.Instant processedAt) {}
    public record BankChangeView(String id, String clientId, String clientName, String currentBankId, String currentBankName,
                                 String targetBankId, String targetBankName, BankChangeStatus status, String rejectionReason,
                                 java.time.Instant createdAt, java.time.Instant processedAt) {}
}
