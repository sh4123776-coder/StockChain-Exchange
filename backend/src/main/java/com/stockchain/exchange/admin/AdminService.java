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
    private final String currency;

    public AdminService(ParticipantRepository participants, UserAccountRepository users, CashAccountRepository accounts,
                        CashEntryRepository entries, AuditEventRepository audit, PasswordEncoder passwords,
                        @Value("${stockchain.currency:TND}") String currency) {
        this.participants = participants;
        this.users = users;
        this.accounts = accounts;
        this.entries = entries;
        this.audit = audit;
        this.passwords = passwords;
        this.currency = currency;
    }

    @Transactional
    public Participant createOrganization(String actorId, ParticipantType type, String name, String registrationCode, String email, String temporaryPassword) {
        if (type != ParticipantType.COMPANY && type != ParticipantType.BANK) throw ApiException.badRequest("ORGANIZATION_TYPE_INVALID", "Seules les sociétés et banques peuvent être créées ici.");
        if (users.existsByEmailIgnoreCase(email)) throw ApiException.conflict("EMAIL_EXISTS", "Cette adresse e-mail est déjà utilisée.");
        Participant participant = participants.save(new Participant(type, name, registrationCode, ParticipantStatus.ACTIVE));
        users.save(new UserAccount(participant, email, passwords.encode(temporaryPassword), true));
        accounts.save(new CashAccount(participant, currency));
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
        CashAccount account = accounts.findLockedByOwner(participantId).orElseThrow(() -> ApiException.notFound("CASH_ACCOUNT_NOT_FOUND", "Compte espèces introuvable."));
        account.credit(amount);
        entries.save(new CashEntry(account, EntryDirection.CREDIT, amount, "DEMO_FUNDING", actorId));
        audit.save(new AuditEvent(actorId, "DEMO_ACCOUNT_FUNDED", "PARTICIPANT", participantId, amount.toPlainString()));
        return account;
    }

    public List<Participant> listParticipants() { return participants.findAll(); }
    public List<AuditEvent> audit() { return audit.findTop200ByOrderByCreatedAtDesc(); }
}

