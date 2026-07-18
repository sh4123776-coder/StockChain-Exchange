package com.stockchain.exchange.ledger;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("!fabric")
public class LocalProofPublisher implements ProofPublisher {
    private final Map<String, String> proofs = new ConcurrentHashMap<>();

    @Override
    public SubmissionResult submit(String tradeId, String payload, String payloadHash) {
        String previous = proofs.putIfAbsent(tradeId, payloadHash);
        if (previous != null && !previous.equals(payloadHash)) throw new IllegalStateException("Une preuve différente existe déjà pour la transaction " + tradeId);
        return new SubmissionResult("local-" + UUID.randomUUID());
    }

    @Override
    public boolean verify(String tradeId, String payloadHash) { return payloadHash.equals(proofs.get(tradeId)); }
}
