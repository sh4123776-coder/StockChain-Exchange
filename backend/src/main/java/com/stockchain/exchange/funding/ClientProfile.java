package com.stockchain.exchange.funding;

import com.stockchain.exchange.common.DomainTypes.ClientRelationshipStatus;
import com.stockchain.exchange.identity.Participant;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "client_profile")
public class ClientProfile {
    @Id private String id;
    @OneToOne(optional = false) @JoinColumn(name = "client_id", unique = true) private Participant client;
    @ManyToOne(optional = false) @JoinColumn(name = "bank_id") private Participant bank;
    @Enumerated(EnumType.STRING) private ClientRelationshipStatus relationshipStatus;
    private Instant linkedAt;
    @Version private long version;

    protected ClientProfile() {}

    public ClientProfile(Participant client, Participant bank) {
        this.id = UUID.randomUUID().toString();
        this.client = client;
        this.bank = bank;
        this.relationshipStatus = ClientRelationshipStatus.ACTIVE;
        this.linkedAt = Instant.now();
    }

    public Participant getClient() { return client; }
    public Participant getBank() { return bank; }
    public ClientRelationshipStatus getRelationshipStatus() { return relationshipStatus; }
    public Instant getLinkedAt() { return linkedAt; }
    public void beginTransfer() { relationshipStatus = ClientRelationshipStatus.TRANSFER_PENDING; }
    public void cancelTransfer() { relationshipStatus = ClientRelationshipStatus.ACTIVE; }
    public void changeBank(Participant targetBank) {
        bank = targetBank;
        linkedAt = Instant.now();
        relationshipStatus = ClientRelationshipStatus.ACTIVE;
    }
}
