-- A payment node may be collected over several receipts; each receipt keeps its own date
-- so period-based income stays correct.
CREATE TABLE payment_receipts (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    payment_id   INTEGER NOT NULL REFERENCES contract_payments(id),
    amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
    received_at  TEXT    NOT NULL,
    notes        TEXT,
    created_at   TEXT    NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_payment_receipts_payment ON payment_receipts(payment_id, received_at);

-- Set when the user accepts a short payment and stops collecting the remainder.
ALTER TABLE contract_payments ADD COLUMN settled_at TEXT;

INSERT INTO payment_receipts(payment_id, amount_cents, received_at)
SELECT id, actual_amount_cents, actual_received_at
FROM contract_payments
WHERE actual_received_at IS NOT NULL AND COALESCE(actual_amount_cents, 0) > 0;

-- Before this migration "marked received" meant the node was closed even when short-paid;
-- keep that meaning so old nodes do not reappear as receivables.
UPDATE contract_payments
SET settled_at = actual_received_at
WHERE actual_received_at IS NOT NULL
  AND COALESCE(actual_amount_cents, 0) < expected_amount_cents;

ALTER TABLE contract_payments DROP COLUMN actual_amount_cents;
ALTER TABLE contract_payments DROP COLUMN actual_received_at;
