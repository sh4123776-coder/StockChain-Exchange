package com.stockchain.exchange.admin;

import com.stockchain.exchange.audit.AuditEvent;
import com.stockchain.exchange.audit.AuditEventRepository;
import com.stockchain.exchange.common.ApiException;
import com.stockchain.exchange.common.DomainTypes.EntryDirection;
import com.stockchain.exchange.common.DomainTypes.ParticipantStatus;
import com.stockchain.exchange.common.DomainTypes.ParticipantType;
import com.stockchain.exchange.identity.Participant;
import com.stockchain.exchange.identity.ParticipantRepository;
import com.stockchain.exchange.identity.UserAccount;
import com.stockchain.exchange.identity.UserAccountRepository;
import com.stockchain.exchange.funding.ClientAccountProvisioner;
import com.stockchain.exchange.funding.FundingEntry;
import com.stockchain.exchange.funding.FundingEntryRepository;
import com.stockchain.exchange.funding.SettlementAccount;
import com.stockchain.exchange.funding.SettlementAccountRepository;
import com.stockchain.exchange.common.DomainTypes.FundingAccountType;
import com.stockchain.exchange.trading.CashAccount;
import com.stockchain.exchange.trading.CashAccountRepository;
import com.stockchain.exchange.trading.CashEntry;
import com.stockchain.exchange.trading.CashEntryRepository;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AdminService {
    private final ParticipantRepository participants;
    private final UserAccountRepository users;
    private final CashAccountRepository accounts;
    private final CashEntryRepository entries;
    private final AuditEventRepository audit;
    private final PasswordEncoder passwords;
    private final ClientAccountProvisioner accountProvisioner;
    private final SettlementAccountRepository settlementAccounts;
    private final FundingEntryRepository fundingEntries;
    private final String currency;

    public AdminService(ParticipantRepository participants, UserAccountRepository users, CashAccountRepository accounts,
                        CashEntryRepository entries, AuditEventRepository audit, PasswordEncoder passwords,
                        ClientAccountProvisioner accountProvisioner, SettlementAccountRepository settlementAccounts,
                        FundingEntryRepository fundingEntries,
                        @Value("${stockchain.currency:TND}") String currency) {
        this.participants = participants;
        this.users = users;
        this.accounts = accounts;
        this.entries = entries;
        this.audit = audit;
        this.passwords = passwords;
        this.accountProvisioner = accountProvisioner;
        this.settlementAccounts = settlementAccounts;
        this.fundingEntries = fundingEntries;
        this.currency = currency;
    }

    @Transactional
    public Participant createOrganization(String actorId, ParticipantType type, String name, String registrationCode, String email, String temporaryPassword) {
        if (type != ParticipantType.COMPANY && type != ParticipantType.BANK) throw ApiException.badRequest("ORGANIZATION_TYPE_INVALID", "Seules les sociétés et banques peuvent être créées ici.");
        if (users.existsByEmailIgnoreCase(email)) throw ApiException.conflict("EMAIL_EXISTS", "Cette adresse e-mail est déjà utilisée.");
        Participant participant = participants.save(new Participant(type, name, registrationCode, ParticipantStatus.ACTIVE));
        users.save(new UserAccount(participant, email, passwords.encode(temporaryPassword), true));
        accounts.save(new CashAccount(participant, currency));
        accountProvisioner.provisionBank(participant);
        audit.save(new AuditEvent(actorId, "ORGANIZATION_CREATED", "PARTICIPANT", participant.getId(), type.name()));
        return participant;
    }

    @Transactional
    public Participant changeStatus(String actorId, String participantId, ParticipantStatus status) {
        Participant participant = participants.findById(participantId).orElseThrow(() -> ApiException.notFound("PARTICIPANT_NOT_FOUND", "Participant introuvable."));
        if (participant.getType() == ParticipantType.ADMIN) throw ApiException.forbidden("ADMIN_STATUS_PROTECTED", "Le compte administrateur initial est protégé.");
        participant.setStatus(status);
        audit.save(new AuditEvent(actorId, "PARTICIPANT_STATUS_CHANGED", "PARTICIPANT", participantId, status.name()));
        return participant;
    }

    @Transactional
    public CashAccount fund(String actorId, String participantId, BigDecimal amount) {
        if (amount.signum() <= 0) throw ApiException.badRequest("AMOUNT_INVALID", "Le montant doit être strictement positif.");
        Participant participant = participants.findById(participantId).orElseThrow(() -> ApiException.notFound("PARTICIPANT_NOT_FOUND", "Participant introuvable."));
        if (participant.getType() != ParticipantType.BANK && participant.getType() != ParticipantType.COMPANY) {
            throw ApiException.forbidden("PROPRIETARY_FUNDING_FORBIDDEN", "Seuls les comptes propriétaires des banques et sociétés peuvent être initialisés ici.");
        }
        CashAccount account = accounts.findLockedByOwner(participantId).orElseThrow(() -> ApiException.notFound("CASH_ACCOUNT_NOT_FOUND", "Compte espèces introuvable."));
        account.credit(amount);
        entries.save(new CashEntry(account, EntryDirection.CREDIT, amount, "BOOTSTRAP_FUNDING", actorId));
        audit.save(new AuditEvent(actorId, "PROPRIETARY_ACCOUNT_INITIALIZED", "PARTICIPANT", participantId, amount.toPlainString()));
        return account;
    }

    @Transactional
    public SettlementAccount fundSettlement(String actorId, String bankId, BigDecimal amount) {
        if (amount.signum() <= 0) throw ApiException.badRequest("AMOUNT_INVALID", "Le montant doit être strictement positif.");
        Participant bank = participants.findById(bankId).orElseThrow(() -> ApiException.notFound("BANK_NOT_FOUND", "Banque introuvable."));
        if (bank.getType() != ParticipantType.BANK) throw ApiException.badRequest("BANK_REQUIRED", "Le compte de règlement appartient obligatoirement à une banque.");
        accountProvisioner.provisionBank(bank);
        SettlementAccount account = settlementAccounts.findLockedByBankId(bankId)
            .orElseThrow(() -> ApiException.notFound("SETTLEMENT_ACCOUNT_NOT_FOUND", "Compte de règlement introuvable."));
        account.credit(amount);
        fundingEntries.save(new FundingEntry(FundingAccountType.SETTLEMENT, account.getId(), EntryDirection.CREDIT,
            amount, "BOOTSTRAP_FUNDING", actorId));
        audit.save(new AuditEvent(actorId, "SETTLEMENT_ACCOUNT_INITIALIZED", "BANK", bankId, amount.toPlainString()));
        return account;
    }

    public List<Participant> listParticipants() { return participants.findAll(); }
    public List<AuditEvent> audit() { return audit.findTop200ByOrderByCreatedAtDesc(); }
}
