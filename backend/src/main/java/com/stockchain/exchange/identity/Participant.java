package com.stockchain.exchange.identity;

import com.stockchain.exchange.common.DomainTypes.ParticipantStatus;
import com.stockchain.exchange.common.DomainTypes.ParticipantType;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "participant")
public class Participant {
    @Id
    private String id;
    @Enumerated(EnumType.STRING)
    private ParticipantType type;
    private String displayName;
    private String registrationCode;
    @Enumerated(EnumType.STRING)
    private ParticipantStatus status;
    private Instant createdAt;
    @Version
    private long version;

    protected Participant() {}

    public Participant(ParticipantType type, String displayName, String registrationCode, ParticipantStatus status) {
        this.id = UUID.randomUUID().toString();
        this.type = type;
        this.displayName = displayName;
        this.registrationCode = registrationCode;
        this.status = status;
        this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public ParticipantType getType() { return type; }
    public String getDisplayName() { return displayName; }
    public String getRegistrationCode() { return registrationCode; }
    public ParticipantStatus getStatus() { return status; }
    public Instant getCreatedAt() { return createdAt; }
    public long getVersion() { return version; }
    public void setStatus(ParticipantStatus status) { this.status = status; }
}

