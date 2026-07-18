package com.stockchain.exchange.ledger;

import com.stockchain.exchange.common.ApiException;
import com.stockchain.exchange.common.DomainTypes.LedgerStatus;
import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OutboxService {
    private final OutboxEventRepository events;
    private final BlockchainAnchorRepository anchors;
    private final ProofPublisher publisher;

    public OutboxService(OutboxEventRepository events, BlockchainAnchorRepository anchors, ProofPublisher publisher) {
        this.events = events; this.anchors = anchors; this.publisher = publisher;
    }

    @Scheduled(fixedDelayString = "${stockchain.outbox.poll-ms:2000}")
    @Transactional
    public void publishDue() {
        List<OutboxEvent> due = events.findDueLocked(List.of(LedgerStatus.PENDING, LedgerStatus.RETRYING), Instant.now(), PageRequest.of(0, 10));
        for (OutboxEvent event : due) {
            event.submitting();
            try {
                ProofPublisher.SubmissionResult result = publisher.submit(event.getAggregateId(), event.getPayload(), event.getPayloadHash());
                anchors.save(new BlockchainAnchor(event.getAggregateId(), event.getPayloadHash(), result.transactionId()));
                event.confirmed();
            } catch (Exception exception) {
                event.failed(exception.getMessage());
            }
        }
    }

    public List<OutboxView> list() { return events.findAllByOrderByNextAttemptAtAsc().stream().map(OutboxView::of).toList(); }

    @Transactional
    public OutboxView retry(String id) {
        OutboxEvent event = events.findById(id).orElseThrow(() -> ApiException.notFound("OUTBOX_NOT_FOUND", "Événement introuvable."));
        event.retryNow();
        return OutboxView.of(event);
    }

    public VerificationView verify(String tradeId) {
        OutboxEvent event = events.findByAggregateId(tradeId).orElseThrow(() -> ApiException.notFound("PROOF_NOT_FOUND", "Preuve introuvable."));
        BlockchainAnchor anchor = anchors.findById(tradeId).orElse(null);
        try {
            boolean valid = anchor != null && publisher.verify(tradeId, event.getPayloadHash());
            return new VerificationView(tradeId, event.getPayloadHash(), anchor == null ? null : anchor.getFabricTransactionId(), valid);
        } catch (Exception exception) {
            throw ApiException.conflict("LEDGER_UNAVAILABLE", "Le registre est temporairement indisponible.");
        }
    }

    public record OutboxView(String id, String tradeId, LedgerStatus status, int attempts, Instant nextAttemptAt, String lastError, String payloadHash) {
        static OutboxView of(OutboxEvent e) { return new OutboxView(e.getId(), e.getAggregateId(), e.getStatus(), e.getAttempts(), e.getNextAttemptAt(), e.getLastError(), e.getPayloadHash()); }
    }
    public record VerificationView(String tradeId, String payloadHash, String fabricTransactionId, boolean valid) {}
}

