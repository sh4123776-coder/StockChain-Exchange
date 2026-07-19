CREATE TABLE client_profile (
    id VARCHAR2(36) PRIMARY KEY,
    client_id VARCHAR2(36) NOT NULL,
    bank_id VARCHAR2(36) NOT NULL,
    relationship_status VARCHAR2(30) NOT NULL,
    linked_at TIMESTAMP WITH TIME ZONE NOT NULL,
    version NUMBER(19) DEFAULT 0 NOT NULL,
    CONSTRAINT fk_client_profile_client FOREIGN KEY (client_id) REFERENCES participant(id),
    CONSTRAINT fk_client_profile_bank FOREIGN KEY (bank_id) REFERENCES participant(id),
    CONSTRAINT uk_client_profile_client UNIQUE (client_id),
    CONSTRAINT ck_client_relationship_status CHECK (relationship_status IN ('ACTIVE','TRANSFER_PENDING'))
);

CREATE TABLE client_cash_account (
    id VARCHAR2(36) PRIMARY KEY,
    client_id VARCHAR2(36) NOT NULL,
    bank_id VARCHAR2(36) NOT NULL,
    balance NUMBER(19,4) DEFAULT 0 NOT NULL,
    currency VARCHAR2(3) NOT NULL,
    version NUMBER(19) DEFAULT 0 NOT NULL,
    CONSTRAINT fk_client_cash_client FOREIGN KEY (client_id) REFERENCES participant(id),
    CONSTRAINT fk_client_cash_bank FOREIGN KEY (bank_id) REFERENCES participant(id),
    CONSTRAINT uk_client_cash_client UNIQUE (client_id),
    CONSTRAINT ck_client_cash_balance CHECK (balance >= 0)
);

CREATE TABLE bank_client_money_account (
    id VARCHAR2(36) PRIMARY KEY,
    bank_id VARCHAR2(36) NOT NULL,
    balance NUMBER(19,4) DEFAULT 0 NOT NULL,
    currency VARCHAR2(3) NOT NULL,
    version NUMBER(19) DEFAULT 0 NOT NULL,
    CONSTRAINT fk_client_money_bank FOREIGN KEY (bank_id) REFERENCES participant(id),
    CONSTRAINT uk_client_money_bank UNIQUE (bank_id),
    CONSTRAINT ck_client_money_balance CHECK (balance >= 0)
);

CREATE TABLE settlement_account (
    id VARCHAR2(36) PRIMARY KEY,
    bank_id VARCHAR2(36) NOT NULL,
    balance NUMBER(19,4) DEFAULT 0 NOT NULL,
    currency VARCHAR2(3) NOT NULL,
    version NUMBER(19) DEFAULT 0 NOT NULL,
    CONSTRAINT fk_settlement_bank FOREIGN KEY (bank_id) REFERENCES participant(id),
    CONSTRAINT uk_settlement_bank UNIQUE (bank_id),
    CONSTRAINT ck_settlement_balance CHECK (balance >= 0)
);

CREATE TABLE funding_request (
    id VARCHAR2(36) PRIMARY KEY,
    client_id VARCHAR2(36) NOT NULL,
    bank_id VARCHAR2(36) NOT NULL,
    request_type VARCHAR2(20) NOT NULL,
    status VARCHAR2(20) NOT NULL,
    amount NUMBER(19,4) NOT NULL,
    rejection_reason VARCHAR2(500),
    processed_by VARCHAR2(36),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    processed_at TIMESTAMP WITH TIME ZONE,
    version NUMBER(19) DEFAULT 0 NOT NULL,
    CONSTRAINT fk_funding_client FOREIGN KEY (client_id) REFERENCES participant(id),
    CONSTRAINT fk_funding_bank FOREIGN KEY (bank_id) REFERENCES participant(id),
    CONSTRAINT ck_funding_type CHECK (request_type IN ('DEPOSIT','WITHDRAWAL')),
    CONSTRAINT ck_funding_status CHECK (status IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
    CONSTRAINT ck_funding_amount CHECK (amount > 0)
);

CREATE TABLE bank_change_request (
    id VARCHAR2(36) PRIMARY KEY,
    client_id VARCHAR2(36) NOT NULL,
    current_bank_id VARCHAR2(36) NOT NULL,
    target_bank_id VARCHAR2(36) NOT NULL,
    status VARCHAR2(20) NOT NULL,
    rejection_reason VARCHAR2(500),
    processed_by VARCHAR2(36),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    processed_at TIMESTAMP WITH TIME ZONE,
    version NUMBER(19) DEFAULT 0 NOT NULL,
    CONSTRAINT fk_bank_change_client FOREIGN KEY (client_id) REFERENCES participant(id),
    CONSTRAINT fk_bank_change_current FOREIGN KEY (current_bank_id) REFERENCES participant(id),
    CONSTRAINT fk_bank_change_target FOREIGN KEY (target_bank_id) REFERENCES participant(id),
    CONSTRAINT ck_bank_change_status CHECK (status IN ('PENDING','APPROVED','REJECTED','CANCELLED')),
    CONSTRAINT ck_bank_change_distinct CHECK (current_bank_id <> target_bank_id)
);

CREATE TABLE funding_entry (
    id VARCHAR2(36) PRIMARY KEY,
    account_type VARCHAR2(30) NOT NULL,
    account_id VARCHAR2(36) NOT NULL,
    direction VARCHAR2(10) NOT NULL,
    amount NUMBER(19,4) NOT NULL,
    reference_type VARCHAR2(30) NOT NULL,
    reference_id VARCHAR2(100) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT ck_funding_entry_account CHECK (account_type IN ('CLIENT_CASH','CLIENT_MONEY_POOL','SETTLEMENT')),
    CONSTRAINT ck_funding_entry_direction CHECK (direction IN ('DEBIT','CREDIT')),
    CONSTRAINT ck_funding_entry_amount CHECK (amount > 0)
);

CREATE INDEX ix_client_profile_bank ON client_profile(bank_id, relationship_status);
CREATE INDEX ix_funding_bank_status ON funding_request(bank_id, status, created_at);
CREATE INDEX ix_funding_client_time ON funding_request(client_id, created_at);
CREATE INDEX ix_bank_change_target ON bank_change_request(target_bank_id, status, created_at);
CREATE INDEX ix_funding_entry_reference ON funding_entry(reference_type, reference_id);

INSERT INTO bank_client_money_account (id, bank_id, balance, currency, version)
SELECT p.id, p.id, 0, c.currency, 0
FROM participant p
JOIN cash_account c ON c.owner_id = p.id
WHERE p.type = 'BANK';

INSERT INTO settlement_account (id, bank_id, balance, currency, version)
SELECT p.id, p.id, 0, c.currency, 0
FROM participant p
JOIN cash_account c ON c.owner_id = p.id
WHERE p.type = 'BANK';

INSERT INTO client_profile (id, client_id, bank_id, relationship_status, linked_at, version)
SELECT p.id, p.id, (SELECT MIN(b.id) FROM participant b WHERE b.type = 'BANK' AND b.status = 'ACTIVE'), 'ACTIVE', CURRENT_TIMESTAMP, 0
FROM participant p
WHERE p.type = 'CLIENT'
  AND EXISTS (SELECT 1 FROM participant b WHERE b.type = 'BANK' AND b.status = 'ACTIVE');

INSERT INTO client_cash_account (id, client_id, bank_id, balance, currency, version)
SELECT p.id, p.id, cp.bank_id, c.balance, c.currency, 0
FROM participant p
JOIN client_profile cp ON cp.client_id = p.id
JOIN cash_account c ON c.owner_id = p.id
WHERE p.type = 'CLIENT';

UPDATE bank_client_money_account pool
SET balance = (
    SELECT COALESCE(SUM(client_account.balance), 0)
    FROM client_cash_account client_account
    WHERE client_account.bank_id = pool.bank_id
);

INSERT INTO funding_entry (id, account_type, account_id, direction, amount, reference_type, reference_id, created_at)
SELECT c.client_id, 'CLIENT_CASH', c.id, 'CREDIT', c.balance, 'LEGACY_MIGRATION', c.client_id, CURRENT_TIMESTAMP
FROM client_cash_account c
WHERE c.balance > 0;

UPDATE cash_account
SET balance = 0
WHERE owner_id IN (SELECT client_id FROM client_profile);
