-- Move encrypted provider credentials out of the workspace-readable metadata table.
-- The service-role key is used only by the backend; never expose it to Vite/client code.
create table if not exists mp_integration_secrets (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  provider text not null,
  encrypted_credentials text not null,
  updated_at timestamptz not null default now(),
  primary key (workspace_id, provider)
);

-- Preserve existing encrypted values during upgrade, then remove the secret column
-- from the table that authenticated workspace users can query.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'mp_channel_connections'
      and column_name = 'encrypted_credentials'
  ) then
    execute 'insert into mp_integration_secrets(workspace_id,provider,encrypted_credentials,updated_at) '
         || 'select workspace_id,provider,encrypted_credentials,coalesce(updated_at,now()) '
         || 'from mp_channel_connections where encrypted_credentials is not null '
         || 'on conflict (workspace_id,provider) do update set '
         || 'encrypted_credentials=excluded.encrypted_credentials, updated_at=excluded.updated_at';
    alter table mp_channel_connections drop column encrypted_credentials;
  end if;
end $$;

alter table mp_integration_secrets enable row level security;
revoke all on table mp_integration_secrets from anon, authenticated;
-- Intentionally no authenticated policies: only the server service-role client can access secrets.
grant all on table mp_integration_secrets to service_role;

-- Ensure the metadata table never contains secret material and remains workspace scoped.
comment on table mp_integration_secrets is 'Encrypted OAuth/API credentials. Server service-role access only.';
