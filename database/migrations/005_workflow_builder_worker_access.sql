-- MarketPilot v1.7: allow the isolated service-role worker to validate saved workflows.
-- The worker reads only; workflow authoring remains protected by migration 004 RLS.
grant select on public.marketing_workflows to service_role;
