package com.stockchain.exchange.ledger;

public interface ProofPublisher {
    SubmissionResult submit(String tradeId, String payload, String payloadHash) throws Exception;
    boolean verify(String tradeId, String payloadHash) throws Exception;
    record SubmissionResult(String transactionId) {}
}

