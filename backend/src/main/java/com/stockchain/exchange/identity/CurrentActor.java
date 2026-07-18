package com.stockchain.exchange.identity;

import com.stockchain.exchange.common.ApiException;
import com.stockchain.exchange.common.DomainTypes.ParticipantType;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

@Component
public class CurrentActor {
    public Actor get() {
        JwtAuthenticationToken jwt = jwt();
        if (Boolean.TRUE.equals(jwt.getToken().getClaimAsBoolean("passwordChangeRequired"))) {
            throw ApiException.forbidden("PASSWORD_CHANGE_REQUIRED", "Vous devez modifier votre mot de passe temporaire.");
        }
        return actor(jwt);
    }

    public Actor getForPasswordChange() {
        return actor(jwt());
    }

    private JwtAuthenticationToken jwt() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (!(authentication instanceof JwtAuthenticationToken jwt)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "AUTHENTICATION_REQUIRED", "Authentification requise.");
        }
        return jwt;
    }

    private Actor actor(JwtAuthenticationToken jwt) {
        return new Actor(jwt.getToken().getClaimAsString("participantId"), ParticipantType.valueOf(jwt.getToken().getClaimAsString("role")), jwt.getToken().getSubject());
    }

    public record Actor(String participantId, ParticipantType role, String userId) {
        public void require(ParticipantType... allowed) {
            for (ParticipantType type : allowed) if (role == type) return;
            throw ApiException.forbidden("ROLE_FORBIDDEN", "Votre rôle ne permet pas cette opération.");
        }
    }
}
