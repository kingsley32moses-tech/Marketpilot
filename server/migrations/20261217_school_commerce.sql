-- Acedia School Commerce additive migration.
-- The same idempotent schema is applied by server/src/db.js during application startup.
-- Existing course, school, user and meeting rows are referenced, never replaced.
CREATE TABLE IF NOT EXISTS school_commerce_settings (
 school_id INTEGER PRIMARY KEY REFERENCES schools(id) ON DELETE CASCADE,
 store_enabled BOOLEAN NOT NULL DEFAULT FALSE,
 default_currency TEXT NOT NULL DEFAULT 'MWK' CHECK(default_currency IN ('MWK','USD')),
 updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS school_commerce_provider_connections (
 id BIGSERIAL PRIMARY KEY, school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
 provider TEXT NOT NULL CHECK(provider IN ('paypal','telcomw','bank_transfer','card_gateway')),
 currency TEXT NOT NULL CHECK(currency IN ('MWK','USD')),
 status TEXT NOT NULL DEFAULT 'not_configured' CHECK(status IN ('not_configured','pending_verification','active','suspended','disconnected')),
 merchant_label TEXT NOT NULL DEFAULT '', public_config JSONB NOT NULL DEFAULT '{}'::jsonb,
 secret_ciphertext TEXT NOT NULL DEFAULT '', verified_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE(school_id,provider,currency)
);
CREATE TABLE IF NOT EXISTS school_payment_onboarding_requests (
 id BIGSERIAL PRIMARY KEY,
 school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
 requested_by INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 provider TEXT NOT NULL CHECK(provider IN ('paypal','telcomw')),
 currency TEXT NOT NULL CHECK(currency IN ('MWK','USD')),
 legal_business_name TEXT NOT NULL DEFAULT '',
 contact_email TEXT NOT NULL DEFAULT '',
 contact_phone TEXT NOT NULL DEFAULT '',
 country_code TEXT NOT NULL DEFAULT 'MW',
 status TEXT NOT NULL DEFAULT 'request_submitted' CHECK(status IN ('request_submitted','awaiting_provider_confirmation','awaiting_school_documents','approved_for_configuration','rejected','cancelled')),
 provider_case_reference TEXT NOT NULL DEFAULT '',
 notes TEXT NOT NULL DEFAULT '',
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS school_payment_onboarding_school_idx ON school_payment_onboarding_requests(school_id,created_at DESC);
CREATE TABLE IF NOT EXISTS school_course_offerings (
 id BIGSERIAL PRIMARY KEY, school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
 course_id BIGINT NOT NULL REFERENCES learning_courses(id) ON DELETE CASCADE,
 title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT 'General',
 cover_url TEXT NOT NULL DEFAULT '', price NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK(price>=0),
 currency TEXT NOT NULL DEFAULT 'MWK' CHECK(currency IN ('MWK','USD')),
 visibility TEXT NOT NULL DEFAULT 'public' CHECK(visibility IN ('public','unlisted','private')),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
 max_enrolments INTEGER CHECK(max_enrolments IS NULL OR max_enrolments>0),
 created_by INTEGER NOT NULL REFERENCES users(id), created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE(school_id,course_id)
);
CREATE INDEX IF NOT EXISTS school_course_offerings_public_idx ON school_course_offerings(status,visibility,created_at DESC);
CREATE TABLE IF NOT EXISTS school_commerce_orders (
 id BIGSERIAL PRIMARY KEY, school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
 offering_id BIGINT NOT NULL REFERENCES school_course_offerings(id) ON DELETE RESTRICT,
 buyer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
 amount NUMERIC(12,2) NOT NULL CHECK(amount>=0), currency TEXT NOT NULL CHECK(currency IN ('MWK','USD')),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','awaiting_transfer','paid','failed','refunded','cancelled')),
 payment_method TEXT NOT NULL DEFAULT 'bank_transfer', payment_reference TEXT NOT NULL DEFAULT '',
 verified_by INTEGER REFERENCES users(id), verified_at TIMESTAMPTZ,
 idempotency_key TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE(school_id,idempotency_key)
);
CREATE INDEX IF NOT EXISTS school_commerce_orders_school_idx ON school_commerce_orders(school_id,status,created_at DESC);
CREATE TABLE IF NOT EXISTS school_course_enrolments (
 id BIGSERIAL PRIMARY KEY, school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
 offering_id BIGINT NOT NULL REFERENCES school_course_offerings(id) ON DELETE CASCADE,
 learner_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 order_id BIGINT REFERENCES school_commerce_orders(id) ON DELETE SET NULL,
 access_status TEXT NOT NULL DEFAULT 'active' CHECK(access_status IN ('active','revoked','completed')),
 enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), UNIQUE(offering_id,learner_user_id)
);
CREATE TABLE IF NOT EXISTS school_commerce_ledger (
 id BIGSERIAL PRIMARY KEY, school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
 order_id BIGINT REFERENCES school_commerce_orders(id) ON DELETE RESTRICT,
 entry_type TEXT NOT NULL CHECK(entry_type IN ('sale','platform_commission','refund','provider_fee','payout','adjustment')),
 amount NUMERIC(12,2) NOT NULL CHECK(amount>=0), currency TEXT NOT NULL CHECK(currency IN ('MWK','USD')),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','posted','void')),
 reference TEXT NOT NULL DEFAULT '', metadata JSONB NOT NULL DEFAULT '{}'::jsonb, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS school_commerce_ledger_school_idx ON school_commerce_ledger(school_id,currency,status,created_at DESC);
CREATE TABLE IF NOT EXISTS school_commerce_audit (
 id BIGSERIAL PRIMARY KEY, school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
 actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL, action TEXT NOT NULL,
 entity_type TEXT NOT NULL, entity_id TEXT NOT NULL DEFAULT '', details JSONB NOT NULL DEFAULT '{}'::jsonb,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS live_session_commerce (
 meeting_id BIGINT PRIMARY KEY REFERENCES live_meetings(id) ON DELETE CASCADE,
 school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
 price NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK(price>=0), currency TEXT NOT NULL DEFAULT 'MWK' CHECK(currency IN ('MWK','USD')),
 visibility TEXT NOT NULL DEFAULT 'school' CHECK(visibility IN ('public','school','private')),
 max_participants INTEGER CHECK(max_participants IS NULL OR max_participants>0),
 updated_by INTEGER NOT NULL REFERENCES users(id), updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS live_session_admissions (
 id BIGSERIAL PRIMARY KEY, meeting_id BIGINT NOT NULL REFERENCES live_meetings(id) ON DELETE CASCADE,
 school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
 learner_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 order_id BIGINT REFERENCES school_commerce_orders(id) ON DELETE SET NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','admitted','revoked','attended')),
 admitted_at TIMESTAMPTZ, attended_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE(meeting_id,learner_user_id)
);
CREATE TABLE IF NOT EXISTS live_session_payment_requests (
 id BIGSERIAL PRIMARY KEY, meeting_id BIGINT NOT NULL REFERENCES live_meetings(id) ON DELETE CASCADE,
 school_id INTEGER NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
 learner_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 amount NUMERIC(12,2) NOT NULL CHECK(amount>=0), currency TEXT NOT NULL CHECK(currency IN ('MWK','USD')),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','awaiting_transfer','paid','failed','refunded')),
 payment_reference TEXT NOT NULL DEFAULT '', verified_by INTEGER REFERENCES users(id), verified_at TIMESTAMPTZ,
 idempotency_key TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 UNIQUE(meeting_id,learner_user_id), UNIQUE(school_id,idempotency_key)
);
CREATE TABLE IF NOT EXISTS platform_commerce_settings (
 setting_key TEXT PRIMARY KEY, setting_value TEXT NOT NULL, updated_by TEXT NOT NULL DEFAULT '', updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
