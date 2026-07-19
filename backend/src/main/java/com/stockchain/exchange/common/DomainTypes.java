package com.stockchain.exchange.common;

public final class DomainTypes {
    private DomainTypes() {}

    public enum ParticipantType { ADMIN, COMPANY, BANK, CLIENT }
    public enum ParticipantStatus { PENDING, ACTIVE, SUSPENDED }
    public enum OfferAudience { BANK_ONLY, BANK_OR_CLIENT }
    public enum OfferStatus { OPEN, PARTIALLY_FILLED, FILLED, CANCELLED }
    public enum LedgerStatus { PENDING, SUBMITTING, CONFIRMED, RETRYING, DEAD_LETTER }
    public enum EntryDirection { DEBIT, CREDIT }
    public enum HoldingEntryType { ISSUE, BUY, SELL, RESERVE, RELEASE }
    public enum ClientRelationshipStatus { ACTIVE, TRANSFER_PENDING }
    public enum FundingRequestType { DEPOSIT, WITHDRAWAL }
    public enum FundingRequestStatus { PENDING, APPROVED, REJECTED, CANCELLED }
    public enum BankChangeStatus { PENDING, APPROVED, REJECTED, CANCELLED }
    public enum FundingAccountType { CLIENT_CASH, CLIENT_MONEY_POOL, SETTLEMENT }
}
