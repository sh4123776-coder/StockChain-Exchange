package com.stockchain.exchange.identity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_account")
public class UserAccount {
    @Id
    private String id;
    @ManyToOne(optional = false)
    @JoinColumn(name = "participant_id")
    private Participant participant;
    private String email;
    private String passwordHash;
    private boolean passwordChangeRequired;
    private Instant createdAt;

    protected UserAccount() {}

    public UserAccount(Participant participant, String email, String passwordHash, boolean passwordChangeRequired) {
        this.id = UUID.randomUUID().toString();
        this.participant = participant;
        this.email = email.toLowerCase();
        this.passwordHash = passwordHash;
        this.passwordChangeRequired = passwordChangeRequired;
        this.createdAt = Instant.now();
    }

    public String getId() { return id; }
    public Participant getParticipant() { return participant; }
    public String getEmail() { return email; }
    public String getPasswordHash() { return passwordHash; }
    public boolean isPasswordChangeRequired() { return passwordChangeRequired; }
    public Instant getCreatedAt() { return createdAt; }
    public void changePassword(String hash) { passwordHash = hash; passwordChangeRequired = false; }
}

