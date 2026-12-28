-- Initial Acedia subscription payments: manual Airtel Money / TNM Mpamba reconciliation.
-- Additive only; existing subscription and payment history is preserved.
CREATE TABLE IF NOT EXISTS manual_subscription_payment_requests (
 id BIGSERIAL PRIMARY KEY,
 school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
 subscription_id BIGINT NOT NULL REFERENCES school_subscriptions(id) ON DELETE CASCADE,
 serial_reference TEXT NOT NULL UNIQUE,
 amount NUMERIC(12,2) NOT NULL CHECK(amount>0),
 currency TEXT NOT NULL DEFAULT 'MWK' CHECK(currency IN ('MWK','USD')),
 payment_channel TEXT NOT NULL CHECK(payment_channel IN ('Airtel Money','TNM Mpamba')),
 status TEXT NOT NULL DEFAULT 'reference_issued' CHECK(status IN ('reference_issued','payment_reported','verified','rejected','expired')),
 customer_transaction_reference TEXT NOT NULL DEFAULT '',
 customer_note TEXT NOT NULL DEFAULT '',
 verified_by TEXT NOT NULL DEFAULT '',
 verified_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS manual_subscription_payment_status_idx ON manual_subscription_payment_requests(status,created_at DESC);
CREATE INDEX IF NOT EXISTS manual_subscription_payment_school_idx ON manual_subscription_payment_requests(school_id,created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS manual_subscription_one_open_request_uidx ON manual_subscription_payment_requests(subscription_id) WHERE status IN ('reference_issued','payment_reported');
CREATE UNIQUE INDEX IF NOT EXISTS manual_subscription_transaction_reference_uidx ON manual_subscription_payment_requests(customer_transaction_reference) WHERE customer_transaction_reference<>'';
