CREATE TABLE participant (
    id VARCHAR2(36) PRIMARY KEY,
    type VARCHAR2(20) NOT NULL,
    display_name VARCHAR2(120) NOT NULL,
    registration_code VARCHAR2(80),
    status VARCHAR2(20) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    version NUMBER(19) DEFAULT 0 NOT NULL,
    CONSTRAINT ck_participant_type CHECK (type IN ('ADMIN','COMPANY','BANK','CLIENT')),
    CONSTRAINT ck_participant_status CHECK (status IN ('PENDING','ACTIVE','SUSPENDED'))
);

CREATE TABLE user_account (
    id VARCHAR2(36) PRIMARY KEY,
    participant_id VARCHAR2(36) NOT NULL,
    email VARCHAR2(254) NOT NULL,
    password_hash VARCHAR2(255) NOT NULL,
    password_change_required NUMBER(1) DEFAULT 0 NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_user_participant FOREIGN KEY (participant_id) REFERENCES participant(id),
    CONSTRAINT uk_user_email UNIQUE (email)
);

CREATE TABLE refresh_session (
    id VARCHAR2(36) PRIMARY KEY,
    user_id VARCHAR2(36) NOT NULL,
    token_hash VARCHAR2(128) NOT NULL,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    revoked_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_refresh_user FOREIGN KEY (user_id) REFERENCES user_account(id),
    CONSTRAINT uk_refresh_hash UNIQUE (token_hash)
);

CREATE TABLE cash_account (
    id VARCHAR2(36) PRIMARY KEY,
    owner_id VARCHAR2(36) NOT NULL,
    balance NUMBER(19,4) DEFAULT 0 NOT NULL,
    currency VARCHAR2(3) NOT NULL,
    version NUMBER(19) DEFAULT 0 NOT NULL,
    CONSTRAINT fk_cash_owner FOREIGN KEY (owner_id) REFERENCES participant(id),
    CONSTRAINT uk_cash_owner UNIQUE (owner_id),
    CONSTRAINT ck_cash_balance CHECK (balance >= 0)
);

CREATE TABLE instrument (
    id VARCHAR2(36) PRIMARY KEY,
    issuer_id VARCHAR2(36) NOT NULL,
    symbol VARCHAR2(12) NOT NULL,
    name VARCHAR2(120) NOT NULL,
    issued_supply NUMBER(19) NOT NULL,
    available_primary_supply NUMBER(19) NOT NULL,
    reserved_primary_supply NUMBER(19) DEFAULT 0 NOT NULL,
    reference_price NUMBER(19,4) NOT NULL,
    currency VARCHAR2(3) NOT NULL,
    active NUMBER(1) DEFAULT 1 NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    version NUMBER(19) DEFAULT 0 NOT NULL,
    CONSTRAINT fk_instrument_issuer FOREIGN KEY (issuer_id) REFERENCES participant(id),
    CONSTRAINT uk_instrument_symbol UNIQUE (symbol),
    CONSTRAINT ck_instrument_supply CHECK (issued_supply >= 0 AND available_primary_supply >= 0 AND reserved_primary_supply >= 0),
    CONSTRAINT ck_instrument_price CHECK (reference_price > 0)
);

CREATE TABLE holding (
    id VARCHAR2(36) PRIMARY KEY,
    owner_id VARCHAR2(36) NOT NULL,
    instrument_id VARCHAR2(36) NOT NULL,
    quantity NUMBER(19) DEFAULT 0 NOT NULL,
    reserved_quantity NUMBER(19) DEFAULT 0 NOT NULL,
    average_cost NUMBER(19,4) DEFAULT 0 NOT NULL,
    realized_profit NUMBER(19,4) DEFAULT 0 NOT NULL,
    version NUMBER(19) DEFAULT 0 NOT NULL,
    CONSTRAINT fk_holding_owner FOREIGN KEY (owner_id) REFERENCES participant(id),
    CONSTRAINT fk_holding_instrument FOREIGN KEY (instrument_id) REFERENCES instrument(id),
    CONSTRAINT uk_holding_owner_instrument UNIQUE (owner_id, instrument_id),
    CONSTRAINT ck_holding_quantity CHECK (quantity >= 0 AND reserved_quantity >= 0 AND reserved_quantity <= quantity)
);

CREATE TABLE offer (
    id VARCHAR2(36) PRIMARY KEY,
    instrument_id VARCHAR2(36) NOT NULL,
    seller_id VARCHAR2(36) NOT NULL,
    audience VARCHAR2(30) NOT NULL,
    status VARCHAR2(30) NOT NULL,
    unit_price NUMBER(19,4) NOT NULL,
    original_quantity NUMBER(19) NOT NULL,
    filled_quantity NUMBER(19) DEFAULT 0 NOT NULL,
    primary_offer NUMBER(1) DEFAULT 0 NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    version NUMBER(19) DEFAULT 0 NOT NULL,
    CONSTRAINT fk_offer_instrument FOREIGN KEY (instrument_id) REFERENCES instrument(id),
    CONSTRAINT fk_offer_seller FOREIGN KEY (seller_id) REFERENCES participant(id),
    CONSTRAINT ck_offer_price CHECK (unit_price > 0),
    CONSTRAINT ck_offer_quantity CHECK (original_quantity > 0 AND filled_quantity >= 0 AND filled_quantity <= original_quantity)
);

CREATE TABLE trade (
    id VARCHAR2(36) PRIMARY KEY,
    offer_id VARCHAR2(36) NOT NULL,
    instrument_id VARCHAR2(36) NOT NULL,
    buyer_id VARCHAR2(36) NOT NULL,
    seller_id VARCHAR2(36) NOT NULL,
    quantity NUMBER(19) NOT NULL,
    unit_price NUMBER(19,4) NOT NULL,
    total_amount NUMBER(19,4) NOT NULL,
    currency VARCHAR2(3) NOT NULL,
    idempotency_key VARCHAR2(100) NOT NULL,
    request_hash VARCHAR2(100) NOT NULL,
    occurred_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_trade_offer FOREIGN KEY (offer_id) REFERENCES offer(id),
    CONSTRAINT fk_trade_instrument FOREIGN KEY (instrument_id) REFERENCES instrument(id),
    CONSTRAINT fk_trade_buyer FOREIGN KEY (buyer_id) REFERENCES participant(id),
    CONSTRAINT fk_trade_seller FOREIGN KEY (seller_id) REFERENCES participant(id),
    CONSTRAINT uk_trade_buyer_idempotency UNIQUE (buyer_id, idempotency_key)
);

CREATE TABLE cash_entry (
    id VARCHAR2(36) PRIMARY KEY,
    account_id VARCHAR2(36) NOT NULL,
    direction VARCHAR2(10) NOT NULL,
    amount NUMBER(19,4) NOT NULL,
    reference_type VARCHAR2(30) NOT NULL,
    reference_id VARCHAR2(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_cash_entry_account FOREIGN KEY (account_id) REFERENCES cash_account(id)
);

CREATE TABLE holding_entry (
    id VARCHAR2(36) PRIMARY KEY,
    holding_id VARCHAR2(36) NOT NULL,
    type VARCHAR2(20) NOT NULL,
    quantity NUMBER(19) NOT NULL,
    unit_price NUMBER(19,4) NOT NULL,
    reference_id VARCHAR2(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_holding_entry_holding FOREIGN KEY (holding_id) REFERENCES holding(id)
);

CREATE TABLE outbox_event (
    id VARCHAR2(36) PRIMARY KEY,
    aggregate_id VARCHAR2(36) NOT NULL,
    payload CLOB NOT NULL,
    payload_hash VARCHAR2(100) NOT NULL,
    status VARCHAR2(30) NOT NULL,
    attempts NUMBER(10) DEFAULT 0 NOT NULL,
    next_attempt_at TIMESTAMP WITH TIME ZONE NOT NULL,
    last_error VARCHAR2(1000),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    version NUMBER(19) DEFAULT 0 NOT NULL,
    CONSTRAINT uk_outbox_trade UNIQUE (aggregate_id)
);

CREATE TABLE blockchain_anchor (
    trade_id VARCHAR2(36) PRIMARY KEY,
    payload_hash VARCHAR2(100) NOT NULL,
    fabric_transaction_id VARCHAR2(160) NOT NULL,
    confirmed_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT fk_anchor_trade FOREIGN KEY (trade_id) REFERENCES trade(id)
);

CREATE TABLE audit_event (
    id VARCHAR2(36) PRIMARY KEY,
    actor_id VARCHAR2(36) NOT NULL,
    action VARCHAR2(80) NOT NULL,
    target_type VARCHAR2(40) NOT NULL,
    target_id VARCHAR2(100) NOT NULL,
    details CLOB,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX ix_offer_market ON offer(status, audience, created_at);
CREATE INDEX ix_trade_buyer_time ON trade(buyer_id, occurred_at);
CREATE INDEX ix_trade_seller_time ON trade(seller_id, occurred_at);
CREATE INDEX ix_outbox_due ON outbox_event(status, next_attempt_at);
CREATE INDEX ix_audit_time ON audit_event(created_at);

