package com.stockchain.exchange.identity;

import com.stockchain.exchange.common.ApiException;
import com.stockchain.exchange.common.DomainTypes.ParticipantStatus;
import com.stockchain.exchange.common.DomainTypes.ParticipantType;
import com.stockchain.exchange.funding.ClientAccountProvisioner;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.SignatureAlgorithm;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {
    private final UserAccountRepository users;
    private final ParticipantRepository participants;
    private final RefreshSessionRepository sessions;
    private final ClientAccountProvisioner accountProvisioner;
    private final PasswordEncoder passwords;
    private final JwtEncoder jwtEncoder;
    private final SecureRandom random = new SecureRandom();

    public AuthService(UserAccountRepository users, ParticipantRepository participants, RefreshSessionRepository sessions,
                       ClientAccountProvisioner accountProvisioner, PasswordEncoder passwords, JwtEncoder jwtEncoder) {
        this.users = users;
        this.participants = participants;
        this.sessions = sessions;
        this.accountProvisioner = accountProvisioner;
        this.passwords = passwords;
        this.jwtEncoder = jwtEncoder;
    }

    @Transactional
    public AuthResult registerClient(String name, String email, String password, String bankId) {
        if (users.existsByEmailIgnoreCase(email)) throw ApiException.conflict("EMAIL_EXISTS", "Cette adresse e-mail est déjà utilisée.");
        Participant participant = participants.save(new Participant(ParticipantType.CLIENT, name, null, ParticipantStatus.ACTIVE));
        UserAccount user = users.save(new UserAccount(participant, email, passwords.encode(password), false));
        accountProvisioner.provisionClient(participant, bankId);
        return issue(user);
    }

    @Transactional(readOnly = true)
    public List<BankView> activeBanks() {
        return participants.findAllByTypeAndStatusOrderByDisplayNameAsc(ParticipantType.BANK, ParticipantStatus.ACTIVE)
            .stream().map(bank -> new BankView(bank.getId(), bank.getDisplayName(), bank.getRegistrationCode())).toList();
    }

    @Transactional
    public AuthResult login(String email, String password) {
        UserAccount user = users.findByEmailIgnoreCase(email).orElseThrow(() -> ApiException.forbidden("INVALID_CREDENTIALS", "Identifiants invalides."));
        if (!passwords.matches(password, user.getPasswordHash())) throw ApiException.forbidden("INVALID_CREDENTIALS", "Identifiants invalides.");
        if (user.getParticipant().getStatus() != ParticipantStatus.ACTIVE) throw ApiException.forbidden("ACCOUNT_INACTIVE", "Ce compte n'est pas actif.");
        return issue(user);
    }

    @Transactional
    public AuthResult refresh(String rawToken) {
        RefreshSession session = sessions.findByTokenHash(hash(rawToken)).orElseThrow(() -> ApiException.forbidden("REFRESH_INVALID", "Session invalide."));
        if (!session.isUsable(Instant.now())) throw ApiException.forbidden("REFRESH_EXPIRED", "Session expirée.");
        session.revoke();
        return issue(session.getUser());
    }

    @Transactional
    public void logout(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) return;
        sessions.findByTokenHash(hash(rawToken)).ifPresent(RefreshSession::revoke);
    }

    public UserView current(String userId) {
        UserAccount user = users.findById(userId).orElseThrow(() -> ApiException.notFound("USER_NOT_FOUND", "Utilisateur introuvable."));
        return view(user);
    }

    @Transactional
    public AuthResult changePassword(String userId, String currentPassword, String newPassword) {
        UserAccount user = users.findById(userId)
            .orElseThrow(() -> ApiException.notFound("USER_NOT_FOUND", "Utilisateur introuvable."));
        if (!passwords.matches(currentPassword, user.getPasswordHash())) {
            throw ApiException.forbidden("CURRENT_PASSWORD_INVALID", "Le mot de passe actuel est incorrect.");
        }
        if (passwords.matches(newPassword, user.getPasswordHash())) {
            throw ApiException.conflict("PASSWORD_UNCHANGED", "Le nouveau mot de passe doit être différent.");
        }
        user.changePassword(passwords.encode(newPassword));
        sessions.findAllByUserId(userId).forEach(RefreshSession::revoke);
        return issue(user);
    }

    private AuthResult issue(UserAccount user) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
            .issuer("stockchain-exchange")
            .issuedAt(now)
            .expiresAt(now.plus(Duration.ofMinutes(15)))
            .subject(user.getId())
            .audience(List.of("stockchain-web"))
            .claim("participantId", user.getParticipant().getId())
            .claim("role", user.getParticipant().getType().name())
            .claim("email", user.getEmail())
            .claim("displayName", user.getParticipant().getDisplayName())
            .claim("passwordChangeRequired", user.isPasswordChangeRequired())
            .build();
        String accessToken = jwtEncoder.encode(JwtEncoderParameters.from(JwsHeader.with(SignatureAlgorithm.RS256).build(), claims)).getTokenValue();
        byte[] token = new byte[48];
        random.nextBytes(token);
        String refresh = Base64.getUrlEncoder().withoutPadding().encodeToString(token);
        sessions.save(new RefreshSession(user, hash(refresh), now.plus(Duration.ofDays(7))));
        return new AuthResult(accessToken, 900, refresh, view(user));
    }

    private UserView view(UserAccount user) {
        Participant p = user.getParticipant();
        return new UserView(user.getId(), p.getId(), user.getEmail(), p.getDisplayName(), p.getType(), p.getStatus(), user.isPasswordChangeRequired());
    }

    private String hash(String value) {
        try {
            return Base64.getEncoder().encodeToString(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception exception) {
            throw new IllegalStateException(exception);
        }
    }

    public record AuthResult(String accessToken, long expiresIn, String refreshToken, UserView user) {}
    public record BankView(String id, String name, String registrationCode) {}
    public record UserView(String id, String participantId, String email, String displayName, ParticipantType role, ParticipantStatus status, boolean passwordChangeRequired) {}
}
