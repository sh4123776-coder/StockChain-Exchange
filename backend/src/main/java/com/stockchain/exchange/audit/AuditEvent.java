package com.stockchain.exchange.audit;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "audit_event")
public class AuditEvent {
    @Id
    private String id;
    private String actorId;
    private String action;
    private String targetType;
    private String targetId;
    private String details;
    private Instant createdAt;

    protected AuditEvent() {}

    public AuditEvent(String actorId, String action, String targetType, String targetId, String details) {
        this.id = UUID.randomUUID().toString();
        this.actorId = actorId;
        this.action = action;
        this.targetType = targetType;
        this.targetId = targetId;
        this.details = details;
        this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public String getActorId() { return actorId; }
    public String getAction() { return action; }
    public String getTargetType() { return targetType; }
    public String getTargetId() { return targetId; }
    public String getDetails() { return details; }
    public Instant getCreatedAt() { return createdAt; }
}
