-- MarketPilot initial PostgreSQL schema foundation.
-- Apply only after creating a dedicated production database and reviewing security settings.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE workspaces (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 name TEXT NOT NULL,
 default_currency CHAR(3) NOT NULL DEFAULT 'MWK',
 timezone TEXT NOT NULL DEFAULT 'Africa/Blantyre',
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE workspace_members (
 workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
 user_id UUID NOT NULL,
 role TEXT NOT NULL CHECK (role IN ('owner','admin','operator','analyst')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 PRIMARY KEY(workspace_id,user_id)
);
CREATE TABLE businesses (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
 name TEXT NOT NULL,
 model TEXT NOT NULL,
 description TEXT,
 currency CHAR(3) NOT NULL DEFAULT 'MWK',
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE strategies (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 name TEXT NOT NULL,
 version INTEGER NOT NULL DEFAULT 1,
 configuration JSONB NOT NULL DEFAULT '{}',
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','review','active','paused','archived')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(business_id,name,version)
);
CREATE TABLE campaigns (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 strategy_id UUID REFERENCES strategies(id),
 name TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','scheduled','active','paused','completed','archived')),
 daily_action_limit INTEGER NOT NULL DEFAULT 0 CHECK(daily_action_limit>=0),
 daily_revenue_target NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK(daily_revenue_target>=0),
 auto_pause_on_target BOOLEAN NOT NULL DEFAULT true,
 operating_timezone TEXT NOT NULL DEFAULT 'Africa/Blantyre',
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE channel_connections (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
 provider TEXT NOT NULL,
 external_account_id TEXT,
 status TEXT NOT NULL DEFAULT 'disconnected',
 encrypted_credentials BYTEA,
 granted_scopes TEXT[] NOT NULL DEFAULT '{}',
 connected_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE prospects (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 display_name TEXT,
 source_platform TEXT,
 source_reference TEXT,
 source_url TEXT,
 qualification JSONB NOT NULL DEFAULT '{}',
 consent_status TEXT NOT NULL DEFAULT 'unknown' CHECK(consent_status IN ('unknown','opted_in','opted_out','not_required')),
 suppressed BOOLEAN NOT NULL DEFAULT false,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(business_id,source_platform,source_reference)
);
CREATE TABLE customers (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
 prospect_id UUID REFERENCES prospects(id),
 display_name TEXT NOT NULL,
 contact_data JSONB NOT NULL DEFAULT '{}',
 preferred_channel TEXT,
 consent_status TEXT NOT NULL DEFAULT 'unknown',
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE opportunities (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
 customer_id UUID REFERENCES customers(id),
 prospect_id UUID REFERENCES prospects(id),
 stage TEXT NOT NULL DEFAULT 'discovered',
 outcome TEXT,
 estimated_value NUMERIC(14,2),
 currency CHAR(3) NOT NULL DEFAULT 'MWK',
 source_platform TEXT,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE conversation_events (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
 provider TEXT NOT NULL,
 provider_conversation_id TEXT,
 direction TEXT NOT NULL CHECK(direction IN ('inbound','outbound','internal')),
 event_type TEXT NOT NULL,
 content_redacted TEXT,
 consent_context JSONB NOT NULL DEFAULT '{}',
 occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE payments (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id UUID NOT NULL REFERENCES businesses(id),
 customer_id UUID REFERENCES customers(id),
 opportunity_id UUID REFERENCES opportunities(id),
 provider TEXT NOT NULL,
 provider_reference TEXT NOT NULL,
 amount NUMERIC(14,2) NOT NULL CHECK(amount>=0),
 currency CHAR(3) NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('pending','verified','failed','refunded','reversed')),
 paid_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(provider,provider_reference)
);
CREATE TABLE expenses (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 business_id UUID NOT NULL REFERENCES businesses(id),
 campaign_id UUID REFERENCES campaigns(id),
 category TEXT NOT NULL,
 amount NUMERIC(14,2) NOT NULL CHECK(amount>=0),
 currency CHAR(3) NOT NULL,
 occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE campaign_daily_usage (
 campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
 usage_date DATE NOT NULL,
 actions_count INTEGER NOT NULL DEFAULT 0,
 verified_revenue NUMERIC(14,2) NOT NULL DEFAULT 0,
 paused_reason TEXT,
 PRIMARY KEY(campaign_id,usage_date)
);
CREATE TABLE audit_events (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 workspace_id UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
 actor_user_id UUID,
 action TEXT NOT NULL,
 object_type TEXT,
 object_id UUID,
 metadata JSONB NOT NULL DEFAULT '{}',
 created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_business_workspace ON businesses(workspace_id);
CREATE INDEX idx_campaign_business_status ON campaigns(business_id,status);
CREATE INDEX idx_prospects_business_created ON prospects(business_id,created_at DESC);
CREATE INDEX idx_opportunities_campaign_stage ON opportunities(campaign_id,stage);
CREATE INDEX idx_payments_business_paid ON payments(business_id,paid_at DESC);
CREATE INDEX idx_conversation_customer_time ON conversation_events(customer_id,occurred_at DESC);
